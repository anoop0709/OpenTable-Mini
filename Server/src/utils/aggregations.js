import { Types } from 'mongoose';

const searchRestaurantShould = (query, paths = []) => {
  return paths.map((path) => {
    return {
      autocomplete: {
        query: query,
        path: path,
        fuzzy: { maxEdits: 1 },
      },
    };
  });
};

export const createSearchRestaurantPipeline = ({
  keyword = null,
  pathNames = [],
  date = null,
  restaurantId = null,
}) => {
  const matchStage = restaurantId
    ? {
        $match: {
          _id: new Types.ObjectId(restaurantId),
        },
      }
    : {
        $search: {
          index: 'restaurantSearchIndex',
          compound: {
            should: [...searchRestaurantShould(keyword, pathNames)],
          },
        },
      };
  return [
    matchStage,
    ...(restaurantId
      ? []
      : [
          {
            $addFields: {
              score: { $meta: 'searchScore' },
            },
          },
          {
            $sort: {
              score: -1,
              name: 1,
            },
          },
        ]),
    {
      $lookup: {
        from: 'slots',
        let: { restId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$restaurant_id', '$$restId'] },
                  { $eq: ['$slot_date', date] },
                ],
              },
            },
          },
        ],
        as: 'slotsBooked',
      },
    },
    {
      $lookup: {
        from: 'slotholds',
        let: { restId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$restaurant_id', '$$restId'] },
                  { $eq: ['$slot_date', date] },
                ],
              },
            },
          },
          {
            $group: {
              _id: '$slot_time',
              totalSeatsOnHold: { $sum: '$total_seats_hold' },
            },
          },
          {
            $project: {
              _id: 0,
              slot_time: '$_id',
              totalSeatsOnHold: 1,
            },
          },
        ],
        as: 'slotsHold',
      },
    },
  ];
};

export const holdSeatsPipeline = (restaurantId, date, time) => {
  return [
    {
      $match: {
        restaurant_id: new Types.ObjectId(restaurantId),
        slot_date: date,
        slot_time: time,
      },
    },
    {
      $group: {
        _id: null,
        totalSeatsHold: { $sum: '$total_seats_hold' },
      },
    },
    {
      $project: {
        _id: 0,
        totalSeatsHold: 1,
      },
    },
  ];
};

export const restaurantMenuPipeline = (restaurantId) => {
  return [
    {
      $match: {
        restaurant_id: new Types.ObjectId(restaurantId),
      },
    },
    { $unwind: '$menu' },
    {
      $group: {
        _id: '$menu.item_category',
        items: { $push: '$menu' },
        restaurant_id: { $first: '$restaurant_id' },
      },
    },
    {
      $group: {
        _id: '$restaurant_id',
        menu: {
          $push: {
            k: '$_id',
            v: '$items',
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        restaurant_id: '$_id',
        menu: { $arrayToObject: '$menu' },
      },
    },
  ];
};

export const invitationPipeline = ({ bookingId = null, bookingIds = [] }) => {
  const bookingIdsObjectId = bookingIds?.map((id) => new Types.ObjectId(id));
  const matchStage = bookingIds?.length
    ? { $match: { _id: { $in: bookingIdsObjectId } } }
    : { $match: { _id: new Types.ObjectId(bookingId) } };

  return [
    matchStage,
    {
      $lookup: {
        from: 'restaurants',
        localField: 'restaurant_id',
        foreignField: '_id',
        as: 'restaurant_info',
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'host_user_id',
        foreignField: '_id',
        as: 'user_info',
      },
    },
    { $unwind: '$restaurant_info' },
    { $unwind: '$user_info' },
    {
      $project: {
        _id: 1,
        restaurant_id: 1,
        date: 1,
        time: 1,
        people_count: 1,
        people_joined: 1,
        status: 1,
        can_join: 1,
        booked_by: '$user_info.name',
        restaurant: {
          name: '$restaurant_info.name',
          address: '$restaurant_info.address',
          phoneNumber: '$restaurant_info.phone_number',
          images: '$restaurant_info.images',
        },
      },
    },
  ];
};

export const bookingPipeline = ({ bookingId = null, bookingIds = [] }) => {
  const bookingIdsObjectId = bookingIds?.map((id) => new Types.ObjectId(id));
  const matchStage = bookingIds?.length
    ? { $match: { _id: { $in: bookingIdsObjectId } } }
    : { $match: { _id: new Types.ObjectId(bookingId) } };

  return [
    matchStage,
    { $unwind: '$users' },
    { $unwind: { path: '$users.menu', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'restaurantmenus',
        let: {
          itemId: '$users.menu.item_id',
          restId: '$restaurant_id',
        },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$restaurant_id', '$$restId'] },
            },
          },
          { $unwind: '$menu' },
          { $match: { $expr: { $eq: ['$menu._id', '$$itemId'] } } },
          {
            $project: {
              _id: '$menu._id',
              item_category: '$menu.item_category',
              item_name: '$menu.item_name',
              item_description: '$menu.item_description',
              item_price: '$menu.item_price',
              diet_type: '$menu.diet_type',
              cusine_type: '$menu.cusine_type',
              images: '$menu.images',
            },
          },
        ],
        as: 'menu_details',
      },
    },
    {
      $addFields: {
        'users.menu.item': { $arrayElemAt: ['$menu_details', 0] },
      },
    },
    {
      $group: {
        _id: { bookingId: '$_id', userId: '$users.user_id' },
        restaurant_id: { $first: '$restaurant_id' },
        host_user_id: { $first: '$host_user_id' },
        date: { $first: '$date' },
        time: { $first: '$time' },
        people_count: { $first: '$people_count' },
        people_joined: { $first: '$people_joined' },
        status: { $first: '$status' },
        can_join: { $first: '$can_join' },
        user_id: { $first: '$users.user_id' },
        is_host: { $first: '$users.is_host' },
        menu: { $push: '$users.menu' },
      },
    },
    {
      $group: {
        _id: '$_id.bookingId',
        restaurant_id: { $first: '$restaurant_id' },
        host_user_id: { $first: '$host_user_id' },
        date: { $first: '$date' },
        time: { $first: '$time' },
        people_count: { $first: '$people_count' },
        people_joined: { $first: '$people_joined' },
        status: { $first: '$status' },
        can_join: { $first: '$can_join' },
        users: {
          $push: {
            user_id: '$user_id',
            is_host: '$is_host',
            menu: '$menu',
          },
        },
      },
    },

    // Lookup restaurant info
    {
      $lookup: {
        from: 'restaurants',
        localField: 'restaurant_id',
        foreignField: '_id',
        as: 'restaurant_info',
      },
    },
    { $unwind: '$restaurant_info' },

    // Lookup host user info
    {
      $lookup: {
        from: 'users',
        localField: 'host_user_id',
        foreignField: '_id',
        as: 'host_info',
      },
    },
    { $unwind: '$host_info' },

    // Final projection
    {
      $project: {
        _id: 1,
        date: 1,
        time: 1,
        people_count: 1,
        people_joined: 1,
        status: 1,
        can_join: 1,
        users: 1,
        booked_by: '$host_info.name',
        restaurant: {
          name: '$restaurant_info.name',
          address: '$restaurant_info.address',
          phoneNumber: '$restaurant_info.phone_number',
          images: '$restaurant_info.images',
        },
      },
    },
  ];
};
